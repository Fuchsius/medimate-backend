function publicUser(user) {
  if (!user || typeof user !== "object") return user;
  const { passwordHash, ...profile } = user;
  return profile;
}

module.exports = { publicUser };
