--[[
  BloxBridge Saweria -> Roblox Server Receiver
  Letakkan sebagai Script di ServerScriptService bernama "SaweriaReceiver"
  Mendukung Open Cloud MessagingService (Realtime) + HttpService Polling (Cadangan / Studio)
  Pastikan Game Settings -> Security -> Allow HTTP Requests = ON
]]

local HttpService = game:GetService("HttpService")
local MessagingService = game:GetService("MessagingService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local CONFIG = {
	POLL_URL = "https://DOMAIN-KAMU.vercel.app/api/saweria/poll/BRIDGE_ID_KAMU",
	POLL_TOKEN = "POLL_TOKEN_KAMU",
	MESSAGING_TOPIC = "SaweriaDonation",
	ENABLE_OPEN_CLOUD = true,
	ENABLE_POLLING = true,
	POLL_INTERVAL_SECONDS = 5,
}

local remoteEvent = ReplicatedStorage:FindFirstChild("SaweriaDonationEvent")
if not remoteEvent then
	remoteEvent = Instance.new("RemoteEvent")
	remoteEvent.Name = "SaweriaDonationEvent"
	remoteEvent.Parent = ReplicatedStorage
end

local seenDonations: { [string]: number } = {}
local function markAndCheckDuplicate(donationId: string): boolean
	if not donationId or donationId == "" then
		return false
	end
	if seenDonations[donationId] then
		return true
	end
	seenDonations[donationId] = os.time()

	local now = os.time()
	for id, ts in pairs(seenDonations) do
		if now - ts > 600 then
			seenDonations[id] = nil
		end
	end
	return false
end

local function broadcastDonation(data: { [string]: any })
	local donationId = tostring(data.id or "")
	if markAndCheckDuplicate(donationId) then
		return
	end

	remoteEvent:FireAllClients({
		id = donationId,
		donatorName = tostring(data.donator_name or data.donatorName or "Seseorang"),
		amount = tonumber(data.amount) or 0,
		message = tostring(data.message or ""),
		isTest = data.is_test == true or data.isTest == true,
	})
end

if CONFIG.ENABLE_OPEN_CLOUD then
	task.spawn(function()
		local ok, err = pcall(function()
			MessagingService:SubscribeAsync(CONFIG.MESSAGING_TOPIC, function(msg)
				local decodeOk, payload = pcall(function()
					return HttpService:JSONDecode(msg.Data)
				end)
				if decodeOk and type(payload) == "table" then
					broadcastDonation(payload)
				end
			end)
		end)
		if not ok then
			warn("[Saweria] MessagingService info:", err)
		end
	end)
end

if CONFIG.ENABLE_POLLING then
	task.spawn(function()
		local lastCursorMs = DateTime.now().UnixTimestampMillis
		while true do
			local url = CONFIG.POLL_URL
				.. "?since=" .. tostring(lastCursorMs)
				.. "&token=" .. HttpService:UrlEncode(CONFIG.POLL_TOKEN)

			local ok, response = pcall(function()
				return HttpService:RequestAsync({
					Url = url,
					Method = "GET",
					Headers = { ["Accept"] = "application/json" },
				})
			end)

			if ok and response.Success then
				local decodeOk, body = pcall(function()
					return HttpService:JSONDecode(response.Body)
				end)
				if decodeOk and type(body) == "table" and body.ok == true then
					if type(body.serverTimeMs) == "number" and body.serverTimeMs > lastCursorMs then
						lastCursorMs = body.serverTimeMs
					end
					if type(body.donations) == "table" then
						for _, donation in ipairs(body.donations) do
							broadcastDonation(donation)
						end
					end
				end
			end
			task.wait(CONFIG.POLL_INTERVAL_SECONDS)
		end
	end)
end
