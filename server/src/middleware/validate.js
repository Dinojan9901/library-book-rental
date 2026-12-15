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
