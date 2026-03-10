import axios from "axios";

const api = axios.create({
    baseURL: "http://localhost:3000",
    withCredentials: true
})

export async function register({ username, email, password }) {
    try {
        const response = await api.post("/api/auth/register", {
            username, email, password
        }, {
            // to accept the cookies
            withCredentials: true
        })

        // return the data inside the response
        return response.data;
    } catch (error) {
        if (error.response?.status !== 401) {
            console.log(error);
        }
        return null;
    }
}
export async function login({ email, password }) {
    try {
        const response = await api.post("/api/auth/login", {
            email, password
        }, {
            withCredentials: true
        })

        return response.data;
    } catch (error) {
        if (error.response?.status !== 401) {
            console.log(error);
        }
        return null;
    }
}
export async function logout() {
    try {
        const response = await api.get("/api/auth/logout", {

            withCredentials: true
        })

        return response.data;
    } catch (error) {
        if (error.response?.status !== 401) {
            console.log(error);
        }
        return null;
    }
}
export async function getMe() {
    try {
        const response = await api.get("/api/auth/get-me", {

            withCredentials: true
        })

        return response.data;
    } catch (error) {
        if (error.response?.status !== 401) {
            console.log(error);
        }
        return null;
    }
}
