function serialiseFirestoreValue(value) {
  if (value && typeof value.toDate === "function") return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serialiseFirestoreValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, serialiseFirestoreValue(item)]),
    );
  }
  return value;
}

function serialiseDocument(snapshot, idField) {
  return { [idField]: snapshot.id, ...serialiseFirestoreValue(snapshot.data()) };
}

function serialiseDocuments(snapshot, idField) {
  return snapshot.docs.map((document) => serialiseDocument(document, idField));
}

module.exports = { serialiseDocument, serialiseDocuments };
