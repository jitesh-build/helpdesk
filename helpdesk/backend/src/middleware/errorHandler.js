const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const env = require('../config/env');

function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let status = 500;
  let message = 'Internal server error';
  let errorCode = 'INTERNAL_ERROR';
  let details;

  if (err.isApiError) {
    ({ statusCode: status, message, errorCode, details } = err);
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON body';
    errorCode = 'INVALID_JSON';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body too large';
    errorCode = 'PAYLOAD_TOO_LARGE';
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid value for ${err.path}`;
    errorCode = 'INVALID_ID';
  } else if (err.name === 'ValidationError' && err.errors) {
    status = 400;
    message = 'Validation failed';
    errorCode = 'VALIDATION_ERROR';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.code === 11000) {
    status = 409;
    message = 'A record with that value already exists';
    errorCode = 'DUPLICATE';
  } else if (err.statusCode && err.statusCode < 500) {
    status = err.statusCode;
    message = err.message;
  }

  if (status >= 500) {
    logger.error(`${req.method} ${req.originalUrl}`, err);
    if (env.isProd) message = 'Internal server error';
    else message = err.message || message;
  }

  res.status(status).json({ success: false, error: { message, code: errorCode, details } });
}

module.exports = { notFoundHandler, errorHandler };
