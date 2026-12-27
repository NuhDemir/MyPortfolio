export const validateRequest = (schema, property = "body") => {
  const middleware = (req, res, next) => {
  const data = req[property];

  try {
    const parsed = schema.parse(data);
    req[property] = parsed;
    next();
  } catch (error) {
    res.status(400).json({
      message: "Validation failed",
      errors: error.issues ?? [],
    });
  }
  };
  // OpenAPI üretici şemayı buradan okur
  return Object.assign(middleware, { schema });
};

export default validateRequest;
