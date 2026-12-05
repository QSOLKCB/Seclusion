// SPDX-License-Identifier: Apache-2.0
// The city keeps its existing vault. This transient handoff can exceed the
// localStorage string quota. Both directions verify the selected recording.
async function transact(mode, action) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('seclusion.long-night.handoff', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('departure');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('departure', mode);
      const request = action(tx.objectStore('departure'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error || Error('Departure transfer interrupted.'));
    });
  } finally { db.close(); }
}
export async function stageDeparture(text,night=null) {
  const ticket = crypto.randomUUID();
  await transact('readwrite', store => store.put({ticket, text, night}, 'current'));
  return ticket;
}
async function handoff(ticket) {
  const record = await transact('readonly', store => store.get('current'));
  if (!record || record.ticket !== ticket) throw Error('Departure expired. Reopen the city or import your exported campaign.');
  return record;
}

export async function readDeparture(ticket){return (await handoff(ticket)).text;}
export async function readNightReturn(ticket){
  const {night}=await handoff(ticket);
  if(typeof night!=='string')throw Error('This departure has no Long Night return recording.');
  return night;
}
