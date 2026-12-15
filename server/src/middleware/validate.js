// Checks the request against Zod schemas before the route handler runs.
// Usage: router.post('/register', validate({ body: registerSchema }), handler)
//
// The parsed (clean, typed) values go in req.validated. We don't write them back
// into req.query, because in Express 5 req.query is a read-only getter.
// If a check fails, Zod throws a ZodError and errorHandler turns it into a 400.
function validate(schemas) {
  return (req, res, next) => {
    req.validated = {};
    for (const part of ['body', 'query', 'params']) {
      if (schemas[part]) {
        req.validated[part] = schemas[part].parse(req[part] ?? {});
      }
    }
    next();
  };
}

module.exports = validate;
