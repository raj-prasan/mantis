import {hc} from "hono/client"
import type {AppType} from "@mantis/server"

const apiUrl = process.env.API_URL?.trim() || "http://localhost:3000";

export const apiClient = hc<AppType>(apiUrl)