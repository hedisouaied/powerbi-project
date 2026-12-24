"use strict";

/** Route id -> module renderer. "__notifDrawer" is the header bell's drawer. */
import type { Ctx } from "../app";
import { command, story, synthesis, terminal, warroom } from "./command";
import { approvals, audit, calendar, collab, decisions, missions, notifDrawer, notifications, projects, queue, tasks } from "./ops";
import { assistant, detective, forecast, network, profiles, risk, rootcause } from "./intel";
import { compare, crisisSim, sandbox, timemachine, whatif } from "./sim";
import { geo, twin } from "./world";
import { doctor, explorer, settings, sources } from "./datamods";
import { datamgmt, users } from "./admin";
import { cash, team } from "./manage";
import { transfer } from "./transfer";

export type Module = (c: Ctx, el: HTMLElement) => void;
export const MODULES: Record<string, Module> = {
    command, warroom, terminal, cash, story, synthesis,
    queue, missions, tasks, projects, team, approvals, calendar, decisions, notifications, collab, audit,
    assistant, detective, network, risk, rootcause, forecast, profiles,
    whatif, crisis: crisisSim, sandbox, timemachine, compare,
    twin, geo, explorer, doctor, sources, datamgmt, transfer, settings, users,
    __notifDrawer: notifDrawer
};
