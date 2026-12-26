import axios from "axios"

import { confirmFileUploadAPI, uploadFileAPI } from "@/api"

export async function uploadSharedFile(file: File, maxDownload = 0, customKey?: string) {
  const sign = await uploadFileAPI({
    name: file.name,
    key: customKey || undefined,
    maxDownload,
    requireConfirmation: true,
  })
  if (sign.code !== 0) throw new Error(sign.message)

  const { signedUrl, key, uploadId } = sign.data
  // PUT directly to COS, without attaching API credentials.
  await axios.put(signedUrl, file, {
    headers: { "Content-Type": "application/octet-stream" },
  })

  // Older servers do not issue an uploadId. On newer servers, never expose
  // the share key until the server has checked that the object exists.
  if (uploadId != null) {
    const confirm = await confirmFileUploadAPI(uploadId)
    if (confirm.code !== 0) throw new Error(confirm.message)
  }
  return key
}
