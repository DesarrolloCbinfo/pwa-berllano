import { useEffect, useState } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { API_CENTRAL_BASE_URL } from "../config/apiUrls";

type token = {
  claveDepartamento: number;
  clavePerfiles: number;
  contra: string;
  mensaje: string;
  nombre: string;
  usuario: string;
};

const useConsumoApi = () => {
  const { token } = useAuth();

  // Separate initialization code for tokenTemp
  const getInitialTokenTemp = () => {
    const storedToken = localStorage.getItem("token");
    const item = storedToken ? JSON.parse(storedToken) : null;
    return item ? item : null;
  };

  const [tokenTemp, setTokenTemp] = useState<token | null>(getInitialTokenTemp);

  useEffect(() => {
    setTokenTemp(token);
  }, [token]);

  useEffect(() => {
    setrTempToken(tokenTemp);
  }, [tokenTemp]);

  const setrTempToken = (newToken: token | null) => {
    return newToken;
    // Perform actions with the new token here
    //    console.log("New token:", newToken);
  };

const consumoApi = axios.create({
    // Misma URL que usa el store de recursos worker (src/config/apiUrls.ts),
    // para que leer y escribir recursos nunca apunten a servidores distintos.
    baseURL: `${API_CENTRAL_BASE_URL}/`,
    headers: {
      "Content-Type": "application/json",
    },
    timeout: 30000,
  });

  consumoApi.interceptors.request.use(
    (config) => {
      const authToken = tokenTemp;
      if (authToken) {
        config.headers.Authorization = `Bearer ${authToken}`;
      }
      config.headers["Cache-Control"] = "no-cache";
      return config;
    },
    (error) => {
      if (error.response && error.response.status === 401) {
        console.error("Error de CORS:", error.message);
      }
      return Promise.reject(error);
    }
  );

  return { consumoApi };
};

export default useConsumoApi;
