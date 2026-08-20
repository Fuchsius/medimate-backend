function notFound(_request, response) {
  response.status(404).json({ error: "Route not found." });
}

function errorHandler(error, _request, response, _next) {
  console.error(error);
  response.status(error.status || 500).json({ error: "Unable to complete the database operation." });
}

module.exports = { errorHandler, notFound };
