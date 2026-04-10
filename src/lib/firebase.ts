import { initializeApp } from 'firebase/app';
import { getAuth, signOut, onAuthStateChanged, type User } from 'firebase/auth';

const adwConfig = {
  apiKey: "AIzaSyCDMYbu604E083IyEBE__U6KX4I2YaovQA",
  authDomain: "handydash-75858.firebaseapp.com",
  databaseURL: "https://handydash-75858-b3e88.firebaseio.com",
  projectId: "handydash-75858",
  storageBucket: "handydash-75858.appspot.com",
  messagingSenderId: "18967278229",
  appId: "1:18967278229:web:29cb76e816f11f0cb4619c"
};

const app = initializeApp(adwConfig);
export const auth = getAuth(app);

export type { User };
export { signOut, onAuthStateChanged };
