--[[
  BloxBridge Universal License Validator (TANPA LICENSE KEY!)
  - Script ini UNIVERSAL (sama untuk semua pembeli, tidak perlu edit key per pembeli)
  - Otomatis mengecek Akun Roblox pemilik map (game.CreatorId & game.CreatorType)
  - Jika map ada di Community/Group, server otomatis cek ke Roblox API apakah
    OWNER Community tersebut adalah akun Roblox pembeli yang terdaftar!
  - Letakkan sebagai ModuleScript di ServerScriptService bernama "LicenseValidator"
  - Pastikan Game Settings -> Security -> Allow HTTP Requests = ON
]]

local HttpService = game:GetService("HttpService")
local RunService = game:GetService("RunService")

local CONFIG = {
	VERIFY_URL = "https://kael-development.vercel.app/api/license/verify",
	ASSET_CODE = "saweria-system", -- Samakan dengan Kode Produk di dashboard
	ALLOW_IN_STUDIO = true,
	FAIL_OPEN_ON_NETWORK_ERROR = false,
}

local LicenseValidator = {}

function LicenseValidator.Verify(): (boolean, string)
	if CONFIG.ALLOW_IN_STUDIO and RunService:IsStudio() then
		warn("[BloxBridge License] Mode Studio terdeteksi — melewati pengecekan ketat.")
		return true, "Studio Bypass"
	end

	local creatorType = if game.CreatorType == Enum.CreatorType.Group then "Group" else "User"

	local payload = {
		assetCode = CONFIG.ASSET_CODE,
		creatorId = tostring(game.CreatorId),
		creatorType = creatorType,
		universeId = tostring(game.GameId),
		placeId = tostring(game.PlaceId),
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
		print(("[BloxBridge License] VALID — %s (%s)"):format(
			tostring(data.assetName or CONFIG.ASSET_CODE),
			tostring(data.reason or "OK")
		))
		return true, tostring(data.reason or "Valid")
	end

	warn("[BloxBridge License] DITOLAK:", tostring(data.reason or "Akun tidak terdaftar"))
	return false, tostring(data.reason or "Akun Roblox tidak memiliki lisensi")
end

return LicenseValidator
