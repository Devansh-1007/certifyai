import { render, screen } from "@testing-library/react";
import App from "./App";

jest.mock("./api/client", () => ({ get: jest.fn(), post: jest.fn() }));

test("shows the home page to signed-out visitors", () => {
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Certificates anyone can check");
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
});
