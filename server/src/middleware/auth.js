const jwt = require("jsonwebtoken");

function requireAuth(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "You need to log in" });
  }

  const token = header.split(" ")[1];

  try {
    const data = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"]
    });

    if (!Number.isSafeInteger(data.userId) || !Number.isSafeInteger(data.farmId) || data.userId <= 0 || data.farmId <= 0) {
      return res.status(401).json({
        error: "Invalid token data"
      });
}

    req.user = { id: data.userId, farmId: data.farmId };
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

module.exports = requireAuth;
