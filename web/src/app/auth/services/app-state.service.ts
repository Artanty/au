import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { BusEvent } from 'typlib';
import { obs$, Nullable } from '@shared';

// private _appStateService: AppStateService

export type UserActionPayload = Record<string, any>
export type UserAction = BusEvent<UserActionPayload>

export interface UserData {
  userName: string
}
export interface ViewState {
  action: string
  payload?: Record<string, string | boolean>
  scope?: string
}

export interface Tokens {
  access: string,
  refresh: string
}

export interface IAuthDto {
  productName?: string;
  authStrategy: string;
  tokenShareStrategy: string;
  hostOrigin: string;
  payload?: {
    checkBackendUrl: string;
    signUpByDataUrl?: string
    signInByDataUrl: string;
    signInByTokenUrl: string;
  };
  from?: string;
  status?: string;
}

// const defaultConfig: IAuthDto = {
//   productName: "AU",
//   authStrategy: "backend",
//   tokenShareStrategy: 'saveTempDuplicate',
//   payload: {
//     checkBackendUrl: `${process.env['AU_BACK_URL']}/getUpdates`,
//     signUpByDataUrl: `${process.env['AU_BACK_URL']}/auth-token/signup`,
//     signInByDataUrl: `${process.env['AU_BACK_URL']}/auth-token/login`,
//     signInByTokenUrl: "",
//   },
//   from: "AU",
//   status: "init",
// }


@Injectable({
  providedIn: 'root'
})
export class AppStateService {

  public userAction = obs$<Nullable<UserAction>>(null, true, 'au:userAction')
  public isLoggedIn = obs$<boolean>(false, true, 'au:isLoggedIn')
  public userProfile = obs$<Nullable<UserData>>(null, true, 'au:userProfile')
  public view = obs$<Nullable<ViewState>>(null, true, 'au:view')
  public authConfig = obs$<Nullable<IAuthDto>>(null, true, 'au:authConfig')
  public lastRoute = obs$<string>('/', true, 'au:lastRoute')
}

export const getInnerBusEventFlow = (): { from: string, to: string } => ({ from: 'au@web', to: 'au@web' })

export const getTokens = (): Nullable<Tokens> => {
  if (localStorage.getItem(`accessToken`)) {
    return {
      access: localStorage.getItem(`accessToken`) as string,
      refresh: localStorage.getItem(`refreshToken`) as string    
    }
  } else {
    return null
  }
}

