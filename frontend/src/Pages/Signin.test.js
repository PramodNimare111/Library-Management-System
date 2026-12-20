import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import axios from "axios";
import Signin from "./Signin";
import { AuthContext } from "../Context/AuthContext";

jest.mock("axios");

test("submits admissionId and password for a student", async () => {
  axios.post.mockResolvedValue({ data: { _id: "1", isAdmin: false } });
  const dispatch = jest.fn();

  render(
    <AuthContext.Provider value={{ dispatch }}>
      <Signin />
    </AuthContext.Provider>
  );

  fireEvent.change(screen.getByPlaceholderText("Enter Admission ID"), {
    target: { value: "ADM001" },
  });
  fireEvent.change(screen.getByPlaceholderText("Enter Password"), {
    target: { value: "password123" },
  });
  fireEvent.click(screen.getByRole("button", { name: /log in/i }));

  await waitFor(() => {
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining("api/auth/signin"),
      { admissionId: "ADM001", password: "password123" }
    );
    expect(dispatch).toHaveBeenCalledWith({
      type: "LOGIN_SUCCESS",
      payload: { _id: "1", isAdmin: false },
    });
  });
});

test("shows error when login fails", async () => {
  axios.post.mockRejectedValue(new Error("bad"));
  const dispatch = jest.fn();

  render(
    <AuthContext.Provider value={{ dispatch }}>
      <Signin />
    </AuthContext.Provider>
  );

  fireEvent.change(screen.getByPlaceholderText("Enter Admission ID"), {
    target: { value: "ADM001" },
  });
  fireEvent.change(screen.getByPlaceholderText("Enter Password"), {
    target: { value: "wrongpass" },
  });
  fireEvent.click(screen.getByRole("button", { name: /log in/i }));

  expect(await screen.findByText(/can't reach the library server/i)).toBeInTheDocument();
  expect(dispatch).toHaveBeenCalledWith({ type: "LOGIN_FAILURE", payload: expect.anything() });
});
