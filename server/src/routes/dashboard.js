const express = require("express");
const prisma = require("../lib/prisma");
const requireAuth = require("../middleware/auth");

const router = express.Router();

// Get dashboard information for the logged-in farm
router.get("/dashboard", requireAuth, async (req, res) => {
    try {
        const farmId = req.user.farmId;

        // Count all animals belonging to this farm
        const totalAnimals = await prisma.animal.count({
            where: { farmId }
        });

        // Count animals grouped by species
        const animalsBySpecies = await prisma.animal.groupBy({ by: ["species"], where: { farmId }, _count: { id: true } });

        // Count animals grouped by status
        const animalsByStatus = await prisma.animal.groupBy({ by: ["status"], where: { farmId }, _count: { id: true } });

        // Get today's date
        const now = new Date();

        // Count upcoming health events within the next 30 days
        const next30Days = new Date(now);
        next30Days.setDate(next30Days.getDate() + 30);

        const upcomingHealthEvents = await prisma.healthEvent.count({
            where: {
                animal: {
                    farmId: farmId
                },
                nextDueDate: {
                    gte: now,
                    lte: next30Days
                }
            }
        });

        // Count overdue health events
        const overdueHealthEvents = await prisma.healthEvent.count({
            where: {
                animal: {
                    farmId: farmId
                },
                nextDueDate: {
                    lt: now
                }
            }
        });

        // Get the 10 most recently added animals
        const recentAnimals = await prisma.animal.findMany({
            where: { farmId },
            orderBy: { createdAt: "desc" },
            take: 10,
            select: {
                id: true,
                name: true,
                createdAt: true
            }
        });

        // Get the 10 most recent weight records
        const recentWeights = await prisma.weight.findMany({
            where: {
                animal: { farmId }
            },
            orderBy: { date: "desc" },
            take: 10,
            select: {
                id: true,
                date: true,
                weightKg: true,
                animal: {
                    select: { name: true }
                }
            }
        });

        // Get the 10 most recent health events
        const recentHealthEvents = await prisma.healthEvent.findMany({
            where: {
                animal: { farmId }
            },
            orderBy: { date: "desc" },
            take: 10,
            select: {
                id: true,
                type: true,
                date: true,
                description: true,
                animal: {
                    select: { name: true }
                }
            }
        });

        // Combine the records into one activity list
        const recentActivity = [
            ...recentAnimals.map(a => ({
                type: "ANIMAL",
                description: "Registered " + a.name,
                date: a.createdAt
            })),

            ...recentWeights.map(w => ({
                type: "WEIGHT",
                description: "Weight recorded for " + w.animal.name,
                date: w.date
            })),

            ...recentHealthEvents.map(h => ({
                type: "HEALTH",
                description: h.description + " for " + h.animal.name,
                date: h.date
            }))
        ];

        // Sort newest first and keep only 10
        recentActivity.sort((a, b) => new Date(b.date) - new Date(a.date));

        const latestActivity = recentActivity.slice(0, 10);

        return res.json({
            totalAnimals,
            animalsBySpecies,
            animalsByStatus,
            upcomingHealthEvents,
            overdueHealthEvents,
            recentActivity: latestActivity
        });

    } catch (error) {
        console.error("Dashboard error:", error);

        return res.status(500).json({
            error: "Failed to load dashboard."
        });
    }
});

module.exports = router;