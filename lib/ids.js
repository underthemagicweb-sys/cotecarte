const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;
export const isValidId = (id) => typeof id === 'string' && ID_RE.test(id);
