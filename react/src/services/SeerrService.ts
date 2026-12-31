import axios from "axios";
import BaseService from "./BaseService";
import type { SeerrRequestDto } from "@chocosous/shared";

export default class SeerrService extends BaseService {
    getRequests(): Promise<SeerrRequestDto[]> {
        return axios.get<SeerrRequestDto[]>(`${this.apiUrl}/seerr/requests`).then((r) => r.data);
    }
}
