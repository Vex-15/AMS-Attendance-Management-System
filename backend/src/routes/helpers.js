function q(value) {
  return typeof value === "string" && value.length > 0 ? value : null;
}
function fail(res, status, message) {
  res.status(status).json({ error: message });
}
function asyncRoute(handler) {
  return (req, res, next) => {
    handler(req, res).catch(next);
  };
}
export {
  asyncRoute,
  fail,
  q
};
