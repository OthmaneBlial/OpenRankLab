import {storeText} from "../../store.js";
export default function request({url,method,headers,body}) {
  return storeText(url,{method,headers,body});
}
