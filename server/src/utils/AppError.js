// An error we throw on purpose, carrying the HTTP status to send back.
// Example: throw new AppError(409, 'Only 1 copy left');
class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.details = details;
  }
}

module.exports = AppError;
