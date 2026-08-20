const { getUsersCollection } = require("../utils/references");
const { validateEmail } = require("../utils/validation");

function requestedUserEmail(request) {
  return validateEmail(request.body?.userEmail);
}

async function requireIotUser(request, response, next) {
  const userEmail = requestedUserEmail(request);
  if (!userEmail) {
    return response.status(400).json({ error: "A valid configured user email is required." });
  }

  try {
    const users = await getUsersCollection().where("email", "==", userEmail).limit(1).get();
    if (users.empty) {
      return response.status(404).json({ error: "The configured user email was not found." });
    }
    request.iotUser = { userId: users.docs[0].id, userEmail };
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { requestedUserEmail, requireIotUser };
