--[[
  BloxBridge License Validator
  Letakkan sebagai ModuleScript di ServerScriptService bernama "LicenseValidator"
  Pastikan Game Settings -> Security -> Allow HTTP Requests = ON
]]

local HttpService = game:GetService("HttpService")
local RunService = game:GetService("RunService")

local CONFIG = {
	VERIFY_URL = "https://DOMAIN-KAMU.vercel.app/api/license/verify",
	LICENSE_KEY = "BLX-XXXX-XXXX-XXXX",
	ALLOW_IN_STUDIO = true,
	FAIL_OPEN_ON_NETWORK_ERROR = false,
}

local LicenseValidator = {}

function LicenseValidator.Verify(): (boolean, string)
	if CONFIG.ALLOW_IN_STUDIO and RunService:IsStudio() then
		warn("[BloxBridge License] Mode Studio terdeteksi — melewati pengecekan ketat.")
		return true, "Studio Bypass"
	end

	local payload = {
		licenseKey = CONFIG.LICENSE_KEY,
		placeId = tostring(game.PlaceId),
		universeId = tostring(game.GameId),
		creatorId = tostring(game.CreatorId),
		jobId = tostring(game.JobId),
	}

	local ok, response = pcall(function()
		return HttpService:RequestAsync({
			Url = CONFIG.VERIFY_URL,
			Method = "POST",
			Headers = {
				["Content-Type"] = "application/json",
			},
			Body = HttpService:JSONEncode(payload),
		})
	end)

	if not ok then
		warn("[BloxBridge License] Gagal menghubungi server lisensi:", response)
		if CONFIG.FAIL_OPEN_ON_NETWORK_ERROR then
			return true, "Network Fail-Open"
		end
		return false, "Gagal menghubungi server lisensi"
	end

	local decodeOk, data = pcall(function()
		return HttpService:JSONDecode(response.Body)
	end)

	if not decodeOk or type(data) ~= "table" then
		return false, "Respons server lisensi tidak valid"
	end

	if data.valid == true then
		print(("[BloxBridge License] VALID untuk '%s'"):format(tostring(data.assetName or "Asset")))
		return true, tostring(data.reason or "Valid")
	end

	warn("[BloxBridge License] DITOLAK:", tostring(data.reason or "Invalid license"))
	return false, tostring(data.reason or "Lisensi tidak valid")
end

return LicenseValidator
