
const express = require("express");
const prisma = require("../lib/prisma");
const requireAuth = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);

const EVENT_TYPES = ["VET_VISIT", "TREATMENT", "VACCINE", "OTHER"];

// Check for a valid positive ID
function validId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Check if an animal belongs to the logged-in farm
async function findAnimal(id, farmId) {
    return prisma.animal.findFirst({
        where: {
            id,
            farmId
        }
    });
}

// Validate a date and convert it to a Date object
function readDate(value) {
    if (typeof value !== "string") return null;

    // Require YYYY-MM-DD format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

    const date = new Date(value + "T00:00:00.000Z");

    if (isNaN(date.getTime())) return null;

    // Reject dates like February 30
    if (date.toISOString().slice(0, 10) !== value) return null;

    return date;
}

// Validate the information for creating or updating a health event
function readHealthEvent(body, partial = false) {
    const b = body || {};
    const data = {};

    // Event type
    if (b.type === undefined) {
        if (!partial) return { error: "Event type is required." };
    } else {
        if (!EVENT_TYPES.includes(b.type)) {
            return { error: "Invalid health event type." };
        }
        data.type = b.type;
    }

    // Event date
    if (b.date === undefined) {
        if (!partial) return { error: "Date is required." };
    } else {
        const date = readDate(b.date);
        if (!date) return { error: "Invalid date. Use YYYY-MM-DD." };
        data.date = date;
    }

    // Description
    if (b.description === undefined) {
        if (!partial) return { error: "Description is required." };
    } else {
        if (
            typeof b.description !== "string" ||
            !b.description.trim()
        ) {
            return { error: "Description cannot be empty." };
        }
        data.description = b.description.trim();
    }

    // Optional text fields
    for (const field of ["product", "dose", "vet"]) {
        if (b[field] !== undefined) {
            if (b[field] !== null && typeof b[field] !== "string") {
                return { error: field + " must be text." };
            }

            data[field] = typeof b[field] === "string" ? b[field].trim() || null : null;
        }
    }

    // Optional cost
    if (b.cost !== undefined) {
        if (b.cost === null || b.cost === "") {
            data.cost = null;
        } else {
            const cost = Number(b.cost);

            if ((typeof b.cost !== "number" && typeof b.cost !== "string") || (typeof b.cost === "string" && !b.cost.trim()) || !Number.isFinite(cost) || cost < 0 ||
            cost > 99999999.99 || Math.round(cost * 100) / 100 !== cost) {
                return { error: "Cost must be a valid non-negative amount with at most two decimal places." };
            }

            data.cost = cost;
        }
    }

    // Optional next due date
    if (b.nextDueDate !== undefined) {
        if (b.nextDueDate === null || b.nextDueDate === "") {
            data.nextDueDate = null;
        } else {
            const date = readDate(b.nextDueDate);
            if (!date) {
                return { error: "Invalid next due date. Use YYYY-MM-DD." };
            }
            data.nextDueDate = date;
        }
    }

    if (partial && Object.keys(data).length === 0) {
        return { error: "No valid fields provided to update." };
    }

    return { data };
}


// GET - Health history for one animal
router.get("/animals/:id/health-events", async (req, res) => {
    try {
        const animalId = validId(req.params.id);

        if (!animalId) {
            return res.status(404).json({ error: "Animal not found." });
        }

        const animal = await findAnimal(animalId, req.user.farmId);

        if (!animal) {
            return res.status(404).json({ error: "Animal not found." });
        }

        const where = { animalId };

        // Optional filter by event type
        if (req.query.type !== undefined) {
            if (typeof req.query.type !== "string" || !EVENT_TYPES.includes(req.query.type)
            ) {
                return res.status(400).json({
                    error: "Invalid health event type."
                });
            }

            where.type = req.query.type;
        }

        const events = await prisma.healthEvent.findMany({
            where,
            orderBy: { date: "desc" }
        });

        return res.json(events);

    } catch (error) {
        console.error("Get health events error:", error);
        return res.status(500).json({
            error: "Failed to retrieve health events."
        });
    }
});


// POST - Create a health event for an animal
router.post("/animals/:id/health-events", async (req, res) => {
    try {
        const animalId = validId(req.params.id);

        if (!animalId) {
            return res.status(404).json({ error: "Animal not found." });
        }

        const animal = await findAnimal(animalId, req.user.farmId);

        if (!animal) {
            return res.status(404).json({ error: "Animal not found." });
        }

        const { error, data } = readHealthEvent(req.body);

        if (error) {
            return res.status(400).json({ error });
        }

        const event = await prisma.healthEvent.create({
            data: {
                ...data,
                animalId
            }
        });

        return res.status(201).json(event);

    } catch (error) {
        console.error("Create health event error:", error);
        return res.status(500).json({
            error: "Failed to create health event."
        });
    }
});


// PUT - Update an existing health event
router.put("/health-events/:eventId", async (req, res) => {
    try {
        const eventId = validId(req.params.eventId);

        if (!eventId) {
            return res.status(404).json({
                error: "Health event not found."
            });
        }

        const { error, data } = readHealthEvent(req.body, true);

        if (error) {
            return res.status(400).json({ error });
        }

        // Update only an event belonging to this farm
        const result = await prisma.healthEvent.updateMany({
            where: {
                id: eventId,
                animal: {
                    farmId: req.user.farmId
                }
            },
            data
        });

        if (result.count === 0) {
            return res.status(404).json({
                error: "Health event not found."
            });
        }

        const event = await prisma.healthEvent.findUnique({
            where: { id: eventId }
        });

        return res.json(event);

    } catch (error) {
        console.error("Update health event error:", error);
        return res.status(500).json({
            error: "Failed to update health event."
        });
    }
});


// DELETE - Delete an existing health event
router.delete("/health-events/:eventId", async (req, res) => {
    try {
        const eventId = validId(req.params.eventId);

        if (!eventId) {
            return res.status(404).json({
                error: "Health event not found."
            });
        }

        // Delete only an event belonging to this farm
        const result = await prisma.healthEvent.deleteMany({
            where: {
                id: eventId,
                animal: {
                    farmId: req.user.farmId
                }
            }
        });

        if (result.count === 0) {
            return res.status(404).json({
                error: "Health event not found."
            });
        }

        return res.status(204).send();

    } catch (error) {
        console.error("Delete health event error:", error);
        return res.status(500).json({
            error: "Failed to delete health event."
        });
    }
});


// GET - Upcoming health events for the farm
router.get("/health-events/upcoming", async (req, res) => {
    try {
        const days = req.query.days === undefined ? 30 : Number(req.query.days);

        if (!Number.isSafeInteger(days) || days < 1 || days > 365 || (req.query.days !== undefined && !/^\d+$/.test(String(req.query.days)))) {
            return res.status(400).json({
                error: "Days must be between 1 and 365."
            });
        }

        // Include today and the next number of calendar days
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);

        const endDate = new Date(today);
        endDate.setUTCDate(endDate.getUTCDate() + days + 1);

        const events = await prisma.healthEvent.findMany({
            where: {
                animal: {
                    farmId: req.user.farmId
                },
                nextDueDate: {
                    gte: today,
                    lt: endDate
                }
            },
            include: {
                animal: {
                    select: {
                        id: true,
                        name: true,
                        tagNumber: true
                    }
                }
            },
            orderBy: {
                nextDueDate: "asc"
            }
        });

        return res.json(events);

    } catch (error) {
        console.error("Upcoming health events error:", error);
        return res.status(500).json({
            error: "Failed to retrieve upcoming health events."
        });
    }
});

router.get("/health-events/overdue", async (req, res) => {
    try {
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);

        const events = await prisma.healthEvent.findMany({
            where: {
                animal: {
                    farmId: req.user.farmId
                },
                nextDueDate: {
                    lt: today
                }
            },
            include: {
                animal: {
                    select: {
                        id: true,
                        name: true,
                        tagNumber: true
                    }
                }
            },
            orderBy: {
                nextDueDate: "asc"
            }
        });

        return res.json(events);

    } catch (error) {
        console.error("Overdue health events error:", error);
        return res.status(500).json({
            error: "Failed to retrieve overdue health events."
        });
    }
});

module.exports = router;
