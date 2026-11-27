import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// `server-only` lanza fuera de un Server Component; en tests es un módulo vacío.
vi.mock("server-only", () => ({}));

afterEach(() => cleanup());
