const ApiError = require('../utils/ApiError');

/**
 * validate({ params, query, body }) - each value is a zod schema.
 * Parsed (coerced, trimmed, defaulted, stripped) values replace the originals,
 * so controllers only ever see validated data.
 */
const validate = (schemas) => (req, _res, next) => {
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part]);
    if (!result.success) {
      return next(
        new ApiError(400, 'Validation failed', {
          errorCode: 'VALIDATION_ERROR',
          details: result.error.issues.map((i) => ({
            field: i.path.join('.') || part,
            message: i.message,
          })),
        })
      );
    }
    req[part] = result.data;
  }
  next();
};

module.exports = validate;
