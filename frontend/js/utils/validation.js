window.Validation = {
  email: value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
  phone: value => /^[+\d][\d\s()-]{6,}$/.test(value)
};
