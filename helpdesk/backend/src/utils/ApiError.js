class ApiError extends Error {
  constructor(statusCode, message, { errorCode, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.isApiError = true;
    Error.captureStackTrace?.(this, ApiError);
  }

  static badRequest(message = 'Bad request', details) {
    return new ApiError(400, message, { errorCode: 'BAD_REQUEST', details });
  }
  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, message, { errorCode: 'UNAUTHORIZED' });
  }
  static forbidden(message = 'You do not have permission to perform this action') {
    return new ApiError(403, message, { errorCode: 'FORBIDDEN' });
  }
  static notFound(message = 'Resource not found') {
    return new ApiError(404, message, { errorCode: 'NOT_FOUND' });
  }
  static conflict(message = 'Conflict') {
    return new ApiError(409, message, { errorCode: 'CONFLICT' });
  }
}

module.exports = ApiError;
