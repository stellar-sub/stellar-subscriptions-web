/**
 * Shared error types for contract and wallet interactions.
 */

export class ContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContractError";
  }
}
