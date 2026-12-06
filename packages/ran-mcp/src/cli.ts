#!/usr/bin/env node
import { startStdioServer } from './server.ts';

startStdioServer(process.argv[2]);
