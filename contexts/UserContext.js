import { createContext, useContext, useState, useEffect } from "react";
import { mutate } from "swr";

const UserContext = createContext(null);

export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("lumen:user");
    if (stored) setUser(JSON.parse(stored));
    setIsLoading(false);
  }, []);

  async function fetchUser() {
    const response = await fetch("/api/v1/user");
    if (response.status === 401 || response.status === 403) {
      clearUser();
      return null;
    }
    if (!response.ok) {
      throw new Error("Failed to load user");
    }
    const data = await response.json();
    localStorage.setItem("lumen:user", JSON.stringify(data));
    setUser(data);
    return data;
  }

  function clearUser() {
    localStorage.removeItem("lumen:user");
    setUser(null);
    // The next account on this tab must not see this one's data.
    mutate(() => true, undefined, { revalidate: false });
  }

  return (
    <UserContext.Provider value={{ user, isLoading, fetchUser, clearUser }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  return useContext(UserContext);
}
