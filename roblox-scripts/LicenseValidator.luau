--[[
  BloxBridge Universal License Guard — AUTO-KICK (TANPA LICENSE KEY!)
  Cara pasang (Plug & Play):
  1. Buat Script di ServerScriptService bernama "LicenseGuard"
  2. Tempel seluruh kode ini ke dalamnya
  3. Aktifkan Game Settings -> Security -> Allow HTTP Requests = ON
]]

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local CONFIG = {
	VERIFY_URL = "https://kael-development.vercel.app/api/license/verify",
	ASSET_CODE = "saweria-system",
	ALLOW_IN_STUDIO = true,
	ACTION_ON_INVALID = "kick", -- "kick" | "destroy" | "kick_and_destroy"
	KICK_MESSAGE = "Map ini menggunakan sistem/asset KaelDevelopment tanpa lisensi resmi! Hubungi owner map.",
	TARGET_FOLDER_TO_DESTROY = "",
	RECHECK_INTERVAL_SECONDS = 300,
	FAIL_OPEN_ON_NETWORK_ERROR = false,
}

local isLicensed: boolean? = nil
local denyReason = "Akun Roblox pemilik map belum terdaftar lisensi."

local function kickPlayer(player: Player)
	local fullMsg = CONFIG.KICK_MESSAGE
	if denyReason ~= "" then
		fullMsg ..= "\n\n[Detail] " .. denyReason
	end
	pcall(function()
		player:Kick(fullMsg)
	end)
end

local function destroyProtectedAsset()
	if CONFIG.TARGET_FOLDER_TO_DESTROY == "" then
		return
	end
	for _, container in ipairs({ workspace, game:GetService("ServerScriptService"), game:GetService("ReplicatedStorage") }) do
		local target = container:FindFirstChild(CONFIG.TARGET_FOLDER_TO_DESTROY)
		if target then
			pcall(function()
				target:Destroy()
			end)
		end
	end
end

local function enforceInvalidLicense(reason: string)
	isLicensed = false
	denyReason = reason
	warn("[LicenseGuard] LISENSI TIDAK VALID:", reason)

	if CONFIG.ACTION_ON_INVALID == "destroy" or CONFIG.ACTION_ON_INVALID == "kick_and_destroy" then
		destroyProtectedAsset()
	end

	if CONFIG.ACTION_ON_INVALID == "kick" or CONFIG.ACTION_ON_INVALID == "kick_and_destroy" then
		for _, player in ipairs(Players:GetPlayers()) do
			kickPlayer(player)
		end
	end
end

Players.PlayerAdded:Connect(function(player)
	if isLicensed == false and (CONFIG.ACTION_ON_INVALID == "kick" or CONFIG.ACTION_ON_INVALID == "kick_and_destroy") then
		kickPlayer(player)
	end
end)

local function verifyLicense(): (boolean, string)
	if CONFIG.ALLOW_IN_STUDIO and RunService:IsStudio() then
		print("[LicenseGuard] Mode Studio aktif — melewati auto-kick.")
		isLicensed = true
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
		local errMsg = "Gagal menghubungi server lisensi (pastikan Allow HTTP Requests = ON)"
		if CONFIG.FAIL_OPEN_ON_NETWORK_ERROR then
			isLicensed = true
			return true, "Network Fail-Open"
		end
		enforceInvalidLicense(errMsg)
		return false, errMsg
	end

	local decodeOk, data = pcall(function()
		return HttpService:JSONDecode(response.Body)
	end)

	if not decodeOk or type(data) ~= "table" then
		enforceInvalidLicense("Respons server lisensi tidak valid")
		return false, "Respons server lisensi tidak valid"
	end

	if data.valid == true then
		isLicensed = true
		print(("[LicenseGuard] LISENSI VALID — %s (%s)"):format(
			tostring(data.assetName or CONFIG.ASSET_CODE),
			tostring(data.reason or "OK")
		))
		return true, tostring(data.reason or "Valid")
	end

	local reason = tostring(data.reason or "Akun Roblox ini tidak memiliki lisensi resmi.")
	enforceInvalidLicense(reason)
	return false, reason
end

task.spawn(function()
	verifyLicense()
	if CONFIG.RECHECK_INTERVAL_SECONDS > 0 then
		while true do
			task.wait(CONFIG.RECHECK_INTERVAL_SECONDS)
			verifyLicense()
		end
	end
end)
