import { ApplicationError } from "./ApplicationError.js";

/** A tool argument that passed the schema but still cannot be used. */
export class InvalidArgumentError extends ApplicationError {
  constructor(message: string) {
    super(message);
  }
}
