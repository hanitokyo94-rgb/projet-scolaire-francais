export interface Question {
  id: string;
  text: string;
  type: "short" | "long";
  required: boolean;
}

export interface Panel {
  id: string;
  name: string;
  channelId: string;
  reviewChannelId: string;
  managerRoles: string[];
  requiredRoles: string[];
  ignoredRoles: string[];
  addRolesOnAccept: string[];
  removeRolesOnAccept: string[];
  addRolesOnReject: string[];
  dmMessageOnAccept: string;
  dmMessageOnReject: string;
  blockAfterReject: boolean;
  blockAfterAccept: boolean;
  buttonLabel: string;
  buttonEmoji: string;
  questions: Question[];
}
