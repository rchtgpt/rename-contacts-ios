import {requireOptionalNativeModule} from 'expo';
import {Platform} from 'react-native';
import type {Book,Card,Edit} from './engine';

// SDK 58 Expo Go embeds expo-contacts 58.0.12. Request only the fields needed.
// The iOS implementation exposes the new Contact class as ContactNext.
type Raw={id:string;givenName?:string|null;familyName?:string|null;company?:string|null};
type Permission={granted:boolean;canAskAgain:boolean;accessPrivileges?:'limited'|'all'|'none'};
type NativeContact = {
  new(id:string):{getDetails(fields:string[]):Promise<Raw>;patch(data:Edit):Promise<void>};
  getAllDetails(fields:string[]):Promise<Raw[]>;
};
type ContactsModule={
  Contact:NativeContact;ContactNext?:NativeContact;
  getPermissionsAsync():Promise<Permission>;requestPermissionsAsync():Promise<Permission>;
};
const contacts=requireOptionalNativeModule<ContactsModule>('ExpoContactsNext');
const Contact=Platform.OS==='ios' ? contacts?.ContactNext ?? contacts?.Contact : contacts?.Contact;
const fields=['givenName','familyName','company'];
function clean(c:Raw):Card {
  return {id:c.id,givenName:c.givenName??'',familyName:c.familyName??'',company:c.company??''};
}

export class AccessError extends Error {}
export async function readCards(){
  if(!contacts || !Contact) throw new Error('Contacts is missing in this build. Open in Expo Go for SDK 58.');
  let auth=await contacts.getPermissionsAsync();
  if(!auth.granted && auth.canAskAgain) auth=await contacts.requestPermissionsAsync();
  if(!auth.granted) throw new AccessError('Allow Contacts access for Expo Go. Full Access scans the entire address book.');
  const cards=(await Contact.getAllDetails(fields)).map(clean);
  return {cards,limited:auth.accessPrivileges==='limited'};
}

export const book:Book={
  async read(id){
    if(!Contact) throw Error();
    return clean(await new Contact(id).getDetails(fields));
  },
  async patch(id,delta){
    if(!Contact) throw Error();
    await new Contact(id).patch(delta);
  }
};
export const model=requireOptionalNativeModule<{available:()=>boolean;isPersonal:(s:string)=>Promise<boolean>}>('NameCheck');
