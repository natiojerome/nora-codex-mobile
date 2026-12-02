export let notificationUnread = 0;
export let notificationOwner = "";
export function setNotificationUnread(value: number, owner = "") {
  notificationUnread = value;
  notificationOwner = owner;
}
