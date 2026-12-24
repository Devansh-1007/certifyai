import { render, screen } from "@testing-library/react";
import App from "./App";

jest.mock("./api/client", () => ({ get: jest.fn(), post: jest.fn() }));

test("shows the home page to signed-out visitors", () => {
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Certificates anyone can check");
  expect(screen.getAllByRole("link", { name: "Sign in" })[0]).toHaveAttribute("href", "/login");
  expect(document.title).toBe("CertifyAI: certificates anyone can check");
});

test("says so when a page doesn't exist", () => {
  window.history.pushState({}, "", "/no-such-page");
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Page not found");
  expect(document.title).toBe("Page not found | CertifyAI");
});

test.each([
  ["/privacy", "Privacy Policy"],
  ["/terms", "Terms of Use"],
])("%s opens without signing in and says how to write to us", (path, title) => {
  window.history.pushState({}, "", path);
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
  expect(document.title).toBe(`${title} | CertifyAI`);
  expect(screen.getAllByRole("link", { name: /@/ })[0]).toHaveAttribute("href", expect.stringMatching(/^mailto:/));
});
