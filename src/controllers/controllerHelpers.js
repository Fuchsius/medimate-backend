async function documentExists(reference) {
  return (await reference.get()).exists;
}

function documentBelongsToUser(snapshot, userId, expected = {}) {
  if (!snapshot.exists || snapshot.data().userId !== userId) return false;
  return Object.entries(expected).every(([field, value]) => snapshot.data()[field] === value);
}

module.exports = { documentBelongsToUser, documentExists };
