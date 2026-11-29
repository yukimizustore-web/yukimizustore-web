// Controller untuk endpoint health check.
// Nanti controller lain (products, orders, dst.) akan mengikuti pola yang sama.

function getHealth(req, res) {
  res.status(200).json({
    success: true,
    message: 'API is running',
  });
}

module.exports = { getHealth };
