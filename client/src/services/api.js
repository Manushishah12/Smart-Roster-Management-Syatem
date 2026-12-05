import axios from "axios";

const rawBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const trimmedBaseUrl = rawBaseUrl.trim().replace(/\/+$/, "");

export const API_BASE_URL = trimmedBaseUrl.endsWith("/api")
  ? trimmedBaseUrl
  : `${trimmedBaseUrl}/api`;

const api = axios.create({
  baseURL: API_BASE_URL
});

export default api;
