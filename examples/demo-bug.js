/**
 * Ctrl+Z for Bugs — Deterministic Demo Bug
 * "If you can't reproduce it, replay it."
 */

function calculateTotal(user) {
    return user.cart.total;
}

const user = undefined;

console.log(calculateTotal(user));
