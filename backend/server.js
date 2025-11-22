const express = require("express");
const cors = require("cors");
const app = express();

app.use(cors());
app.use(express.json());
let coupons = [];

app.post("/create-coupon", (req, res) => {
  const data = req.body;

  if (!data.code || !data.discountType) {
    return res.json({ message: "Missing fields" });
  }

  if (coupons.find(c => c.code === data.code)) {
    return res.json({ message: "Coupon already exists" });
  }

  coupons.push(data);
  res.json({ message: "Coupon created", coupon: data });
});

// Check if eligible
function isEligible(coupon, user, cart, cartValue) {
  const e = coupon.eligibility || {};

  if (e.allowedUserTiers && !e.allowedUserTiers.includes(user.userTier)) {
    return false;
  }

  if (e.minLifetimeSpend && user.lifetimeSpend < e.minLifetimeSpend) {
    return false;
  }

  if (e.minOrdersPlaced && user.ordersPlaced < e.minOrdersPlaced) {
    return false;
  }

  if (e.firstOrderOnly && user.ordersPlaced !== 0) {
    return false;
  }

  if (e.allowedCountries && !e.allowedCountries.includes(user.country)) {
    return false;
  }

  if (e.minCartValue && cartValue < e.minCartValue) {
    return false;
  }

  if (e.minItemsCount) {
    let count = 0;
    cart.items.forEach(it => (count += it.quantity));
    if (count < e.minItemsCount) return false;
  }

  if (e.applicableCategories) {
    const found = cart.items.some(it =>
      e.applicableCategories.includes(it.category)
    );
    if (!found) return false;
  }

  if (e.excludedCategories) {
    const found = cart.items.some(it =>
      e.excludedCategories.includes(it.category)
    );
    if (found) return false;
  }

  return true;
}

// Get Best Coupon
app.post("/best-coupon", (req, res) => {
  const { user, cart } = req.body;

  let cartValue = 0;
  cart.items.forEach(item => {
    cartValue += item.unitPrice * item.quantity;
  });

  let best = null;
  let bestDiscount = 0;

  coupons.forEach(coupon => {
    if (!isEligible(coupon, user, cart, cartValue)) return;

    let discount = 0;

    if (coupon.discountType === "FLAT") {
      discount = coupon.discountValue;
    } else if (coupon.discountType === "PERCENT") {
      discount = (coupon.discountValue / 100) * cartValue;

      if (coupon.maxDiscountAmount) {
        discount = Math.min(discount, coupon.maxDiscountAmount);
      }
    }

    if (discount > bestDiscount) {
      bestDiscount = discount;
      best = coupon;
    }
  });

  res.json({
    coupon: best,
    discount: bestDiscount
  });
});

// Start server
app.listen(5000, () => {
  console.log("Server running on port 5000");
});
