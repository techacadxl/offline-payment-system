// Simple authentication service with fixed credentials
export const AUTH_CREDENTIALS = {
  username: "acadxl system",
  password: "AcadXL@1508"
};

export const authenticateUser = (username: string, password: string): boolean => {
  console.log("Authenticating:", { 
    provided: { username, password }, 
    expected: AUTH_CREDENTIALS 
  });
  const result = username === AUTH_CREDENTIALS.username && password === AUTH_CREDENTIALS.password;
  console.log("Auth result:", result);
  return result;
};

export const isAuthenticated = (): boolean => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('acadxl_authenticated') === 'true';
  }
  return false;
};

export const setAuthenticated = (authenticated: boolean): void => {
  console.log("Setting authenticated:", authenticated);
  if (typeof window !== 'undefined') {
    if (authenticated) {
      localStorage.setItem('acadxl_authenticated', 'true');
      console.log("Authentication set in localStorage");
    } else {
      localStorage.removeItem('acadxl_authenticated');
      console.log("Authentication removed from localStorage");
    }
  }
};

export const logout = (): void => {
  setAuthenticated(false);
};
