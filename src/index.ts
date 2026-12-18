#!/usr/bin/env node
import { ApplicationFactory } from "./ApplicationFactory.js";

/**
 * Entry point: construction and start, nothing else.
 *
 * There is deliberately no configuration check and no exit path here. An MCP
 * client cannot show stderr from a process that died during the handshake; it
 * only says "failed to start". A server that starts and explains the problem
 * in its tool results can be fixed in the same conversation.
 */
await new ApplicationFactory().create().start();
