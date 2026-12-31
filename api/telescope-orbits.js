const { handleTelescopeOrbits } = require('../lib/telescope-orbits');

module.exports = function telescopeOrbits(req, res) {
  return handleTelescopeOrbits(req, res);
};
