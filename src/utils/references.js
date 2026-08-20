const { getDb } = require("../config/firebase");

function getUsersCollection() {
  return getDb().collection("users");
}

function getUserReference(userId) {
  return getUsersCollection().doc(userId);
}

function getMedicinesRootCollection() {
  return getDb().collection("medicines");
}

function getMedicinesCollection(userId) {
  return getMedicinesRootCollection().where("userId", "==", userId);
}

function getMedicineReference(_userId, medicineId) {
  return getMedicinesRootCollection().doc(medicineId);
}

function getSchedulesRootCollection() {
  return getDb().collection("schedules");
}

function getSchedulesCollection(userId, _medicineId) {
  return getSchedulesRootCollection().where("userId", "==", userId);
}

function getScheduleReference(_userId, _medicineId, scheduleId) {
  return getSchedulesRootCollection().doc(scheduleId);
}

function getMedicineUseLogsRootCollection() {
  return getDb().collection("medicineUseLogs");
}

function getMedicineUseLogsCollection(userId) {
  return getMedicineUseLogsRootCollection().where("userId", "==", userId);
}

function getMedicineUseLogReference(_userId, logId) {
  return getMedicineUseLogsRootCollection().doc(logId);
}

function getNotificationsRootCollection() {
  return getDb().collection("notifications");
}

function getNotificationsCollection(userId) {
  return getNotificationsRootCollection().where("userId", "==", userId);
}

function getNotificationReference(_userId, notificationId) {
  return getNotificationsRootCollection().doc(notificationId);
}

function getLocationsRootCollection() {
  return getDb().collection("locations");
}

function getLocationsCollection(userId) {
  return getLocationsRootCollection().where("userId", "==", userId);
}

function getLocationReference(_userId, locationId) {
  return getLocationsRootCollection().doc(locationId);
}

function getAiChatsRootCollection() {
  return getDb().collection("aiChats");
}

function getAiChatsCollection(userId) {
  return getAiChatsRootCollection().where("userId", "==", userId);
}

function getAiChatReference(_userId, chatId) {
  return getAiChatsRootCollection().doc(chatId);
}

function getMedicalBoxRemindersRootCollection() {
  return getDb().collection("medicalBoxReminders");
}

function getMedicalBoxRemindersCollection(userId) {
  return getMedicalBoxRemindersRootCollection().where("userId", "==", userId);
}

function getMedicalBoxReminderReference(_userId, reminderId) {
  return getMedicalBoxRemindersRootCollection().doc(reminderId);
}

module.exports = {
  getAiChatsCollection,
  getAiChatReference,
  getAiChatsRootCollection,
  getLocationReference,
  getLocationsCollection,
  getLocationsRootCollection,
  getMedicalBoxReminderReference,
  getMedicalBoxRemindersCollection,
  getMedicalBoxRemindersRootCollection,
  getMedicineReference,
  getMedicinesCollection,
  getMedicinesRootCollection,
  getMedicineUseLogReference,
  getMedicineUseLogsCollection,
  getMedicineUseLogsRootCollection,
  getNotificationReference,
  getNotificationsCollection,
  getNotificationsRootCollection,
  getScheduleReference,
  getSchedulesCollection,
  getSchedulesRootCollection,
  getUserReference,
  getUsersCollection,
};
