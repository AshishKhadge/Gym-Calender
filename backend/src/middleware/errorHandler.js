export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: `Route ${req.method} ${req.originalUrl} not found.`,
  });
};

export const errorHandler = (err, _req, res, _next) => {
  console.error("API Error:", err);

  if (err?.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      error: Object.values(err.errors)
        .map((e) => e.message)
        .join(", "),
    });
  }

  return res.status(err?.statusCode || 500).json({
    success: false,
    error: err?.message || "Internal server error",
  });
};
