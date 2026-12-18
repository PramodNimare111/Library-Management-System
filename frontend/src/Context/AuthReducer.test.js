import AuthReducer from "./AuthReducer";

const initial = { user: null, isLoading: false, error: false };

test("LOGIN_START marks loading", () => {
  const state = AuthReducer(initial, { type: "LOGIN_START", payload: null });
  expect(state).toEqual({ user: null, isLoading: true, error: false });
});

test("LOGIN_SUCCESS stores the user and stops loading", () => {
  const user = { _id: "1", isAdmin: false };
  const state = AuthReducer(initial, { type: "LOGIN_SUCCESS", payload: user });
  expect(state).toEqual({ user, isLoading: false, error: false });
});

test("LOGIN_FAILURE clears the user and stores the error", () => {
  const state = AuthReducer(initial, {
    type: "LOGIN_FAILURE",
    payload: new Error("bad"),
  });
  expect(state.user).toBeNull();
  expect(state.isLoading).toBe(false);
  expect(state.error).toEqual(new Error("bad"));
});

test("unknown action returns the current state", () => {
  expect(AuthReducer(initial, { type: "NOPE" })).toBe(initial);
});
