const SUPABASE_URL = "https://edgxsmqzqnobgmbjwttd.supabase.co"
const SUPABASE_ANON_KEY = "sb_publishable_lKYXJgCwMck6fnTjH_3ACw_NQVNwVS4"

const { createClient } = supabase;
const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function renderView(templateId, viewId, data) {
    let source = document.querySelector(`#${templateId}`).innerHTML;
    let template = Handlebars.compile(source);
    document.querySelector(`#${viewId}`).innerHTML = template({ data });
}

function handleLogoutButton() {
    document.querySelectorAll('.logout-btn').forEach((btn) => {
        btn.onclick = async (e) => {
            e.preventDefault();
            try {
                await supabaseLogout();
            } catch (error) {
                alert(`Logout Error: ${error.message}`);
            }
        }
    })
}

async function handleUpdateProfile(e) {
    e.preventDefault();

    const name = document.querySelector('#profile-name').value.trim();
    const id = document.querySelector('#profile-id').value;
    const message = document.querySelector('#profile-message');
    if (!name) {
        message.innerText = "Name can not be empty!";
        return;
    }

    try {
        await updateUserProfile(id, name);
        message.innerText = "";
        document.querySelector('#crud-modal #close-btn').click();
        showToast("success", "Your profile has been updated successfully!");
    } catch (error) {
        console.error("Update User Error:", error);
        message.innerText = error.message;
    }
}

(async function initPage() {
    handleLogoutButton();
})();
