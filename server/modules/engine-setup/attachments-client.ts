import {
  AttachmentFailure,
  type AttachmentStorage,
  type AttachmentCommand,
  type AttachmentResult,
} from "../../contracts/attachments.js";
import { callControl, ControlFailure } from "./socket.js";
export class LocalAttachmentsClient implements AttachmentStorage {
  constructor(
    private readonly profile: () => string | undefined,
    private readonly socket = "/run/nora-engine-setup/control.sock",
  ) {}
  async run(workspace: string, session: string, command: AttachmentCommand) {
    try {
      return await callControl<AttachmentResult>(
        this.socket,
        "/workspaces/attachments",
        { workspace, session, command },
        this.profile(),
      );
    } catch (e) {
      const code = e instanceof ControlFailure ? e.code : "";
      throw new AttachmentFailure(
        [
          "ATTACHMENT_INVALID",
          "ATTACHMENT_LIMIT",
          "ATTACHMENT_CONFLICT",
          "ATTACHMENT_NOT_FOUND",
          "ATTACHMENT_BUSY",
        ].includes(code)
          ? (code as ConstructorParameters<typeof AttachmentFailure>[0])
          : "ATTACHMENT_UNAVAILABLE",
      );
    }
  }
}
