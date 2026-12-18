function validate(schemas) {
  return (req, res, next) => {
    // Express 5 makes req.query read-only, so the parsed values are kept here instead.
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
