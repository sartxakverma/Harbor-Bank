const rupees = new Intl.NumberFormat('en-IN');
export function money(amount) {
  return '₹' + rupees.format(amount);
}
